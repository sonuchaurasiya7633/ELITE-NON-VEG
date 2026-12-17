import { useEffect, useState } from 'react';
import { useStore } from '../context/StoreContext';
import { customerFetch, LoginRequiredError } from './customerAuth';

/** Approved reviews of a product, and a function that sends a new one to the shop for approval. */
export function useProductReviews(productId) {
  const { notifyToast, navigate } = useStore();
  const [reviews, setReviews] = useState([]);

  useEffect(() => {
    setReviews([]);
    if (!productId) return undefined;
    let isCurrent = true;
    fetch(`/api/v1/customers/reviews?publicOnly=true&productId=${productId}`)
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then(({ data }) => {
        if (!isCurrent) return;
        setReviews(
          data
            .filter((r) => !r.isDemoData)
            .map((r) => ({ id: r._id, author: r.customerName, rating: r.rating, text: r.comment, date: r.createdAt.slice(0, 10), isVerified: r.isVerifiedPurchase }))
        );
      })
      .catch(() => {}); // The page works without reviews
    return () => {
      isCurrent = false;
    };
  }, [productId]);

  /** True when the review was sent. */
  const sendReview = async ({ rating, text }) => {
    try {
      const res = await customerFetch('/customers/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, rating, comment: text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.errors?.[0]?.message || json.message);
      notifyToast('Thank you! Your review appears after a quick check.');
      return true;
    } catch (err) {
      if (err instanceof LoginRequiredError) {
        notifyToast('Please sign in to write a review.');
        navigate('/login');
      } else notifyToast(err.message || 'Your review could not be sent. Please try again.');
      return false;
    }
  };
  return { reviews, sendReview };
}
