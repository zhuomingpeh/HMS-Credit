"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { SingpassButton } from "./SingpassButton";
import styles from "./FloatingSingpass.module.css";

export function FloatingSingpass({ href, waitForHero = true }: { href: string; waitForHero?: boolean }) {
  const pathname = usePathname();
  return <FloatingSingpassControl key={pathname} href={href} waitForHero={waitForHero} />;
}

function FloatingSingpassControl({ href, waitForHero }: { href: string; waitForHero: boolean }) {
  const [pastActions, setPastActions] = useState(!waitForHero);
  const [ready, setReady] = useState(false);
  const [formFocused, setFormFocused] = useState(false);
  const [formVisible, setFormVisible] = useState(false);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const actions = waitForHero ? document.getElementById("home-primary-actions") : null;
    const form = document.getElementById("apply");
    const footer = document.querySelector("footer");
    const observer = new IntersectionObserver(entries => {
      setReady(true);
      for (const entry of entries) {
        if (entry.target === actions) setPastActions(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
        if (entry.target === form) setFormVisible(entry.isIntersecting);
        if (entry.target === footer) setFooterVisible(entry.isIntersecting);
      }
    });
    const focusIn = () => setFormFocused(true);
    const focusOut = (event: FocusEvent) => setFormFocused(event.relatedTarget instanceof Node && !!form?.contains(event.relatedTarget));
    form?.addEventListener("focusin", focusIn);
    form?.addEventListener("focusout", focusOut);
    for (const target of [actions, form, footer]) if (target) observer.observe(target);
    return () => {
      observer.disconnect();
      form?.removeEventListener("focusin", focusIn);
      form?.removeEventListener("focusout", focusOut);
    };
  }, [waitForHero]);

  return <aside className={styles.floating} aria-label="Start a Singpass application" hidden={!ready || !pastActions || formVisible || formFocused || footerVisible}>
    <span>Ready to apply?</span>
    <SingpassButton href={href} />
  </aside>;
}
