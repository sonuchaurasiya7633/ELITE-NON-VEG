'use client';
import React from 'react';
import { useStore } from '../context/StoreContext';

/** A real link, so it can be opened in a new tab and search engines can follow it. Website pages open without a reload. */
export default function SiteLink({ to, onClick, children, ...props }) {
  const { navigate } = useStore();
  const isPage = /^\/(?!\/)/.test(to);
  return (
    <a
      href={to}
      {...(isPage || !/^https?:/i.test(to) ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
      {...props}
      onClick={(e) => {
        onClick?.(e);
        if (!isPage || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}
