"use client";

import { useId, useRef } from "react";
import { SingpassButton } from "./SingpassButton";
import styles from "./ApplyChoice.module.css";

export function ApplyChoice({ singpassHref }: { singpassHref?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  return <>
    <button type="button" className={`button ${styles.trigger}`} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Apply Now</button>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} aria-describedby={descriptionId}>
      <button type="button" className={styles.close} aria-label="Close application options" onClick={() => dialog.current?.close()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
      </button>
      <h2 id={titleId}>How would you like to apply?</h2>
      <p id={descriptionId}>{singpassHref ? "Retrieve your details with Myinfo for review, or send a short enquiry for our team to follow up." : "Send a short enquiry and our team will contact you about the next step."}</p>
      <div className={styles.options}>
        {singpassHref && <SingpassButton href={singpassHref} />}
        <a className={styles.manual} href="#apply" onClick={event => {
          event.preventDefault();
          dialog.current?.close();
          document.getElementById("apply")?.scrollIntoView({ block: "start" });
          document.getElementById("name")?.focus({ preventScroll: true });
        }}>Send an enquiry</a>
      </div>
      <p className={styles.note}>{!singpassHref && "Singpass is currently unavailable. "}Applications are subject to assessment and approval.</p>
    </dialog>
  </>;
}
