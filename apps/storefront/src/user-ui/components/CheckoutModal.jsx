'use client';
import { useEffect } from 'react';
import { useStore } from '../context/StoreContext';

/**
 * Unified Express Checkout redirect:
 * Any legacy trigger that opens the old checkout modal routes cleanly
 * to the single-page /checkout experience so customers never face two
 * conflicting checkout flows.
 */
export default function CheckoutModal() {
  const { activeModal, setActiveModal, navigate } = useStore();

  useEffect(() => {
    if (activeModal === 'checkout') {
      setActiveModal(null);
      navigate('/checkout');
    }
  }, [activeModal, setActiveModal, navigate]);

  return null;
}
