"use client";

import { useEffect, useState } from "react";
import { SingpassButton } from "./SingpassButton";
import styles from "./FloatingSingpass.module.css";

export function FloatingSingpass({ href }: { href: string }) {
  const [pastActions, setPastActions] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const actions = document.getElementById("home-primary-actions");
    const form = document.getElementById("apply");
    const footer = document.querySelector("footer");
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.target === actions) setPastActions(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
        if (entry.target === form) setFormVisible(entry.isIntersecting);
        if (entry.target === footer) setFooterVisible(entry.isIntersecting);
      }
    });
    for (const target of [actions, form, footer]) if (target) observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return <aside className={styles.floating} aria-label="Start a Singpass application" hidden={!pastActions || formVisible || footerVisible}>
    <span>Ready to apply?</span>
    <SingpassButton href={href} />
  </aside>;
}
