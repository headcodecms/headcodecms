"use client"

import Link from "next/link"
import { useRef } from "react"
import { nav } from "@/components/nav"

// Native <dialog>: focus trap, Escape and inert background come for free.
// All animation is CSS (see .menu in globals.css); JS only opens and closes.
export function MobileMenu() {
  const dialog = useRef<HTMLDialogElement>(null)
  const open = () => dialog.current?.showModal()
  const close = () => dialog.current?.close()

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Open menu"
        aria-haspopup="dialog"
        className="-mr-2 grid size-10 place-items-center md:hidden"
      >
        <span className="menu-icon" />
      </button>

      <dialog ref={dialog} className="menu md:hidden" aria-label="Menu">
        <div className="container-page flex h-16 items-center justify-between">
          <Link href="/" onClick={close} className="text-xl font-semibold tracking-[-0.04em]">
            headcode
          </Link>
          <button type="button" onClick={close} aria-label="Close menu" className="-mr-2 grid size-10 place-items-center">
            <span className="menu-icon" />
          </button>
        </div>

        <nav className="container-page flex flex-col pt-10">
          {nav.map((l, i) => (
            <a
              key={l.label}
              href={l.href}
              onClick={close}
              style={{ "--i": i } as React.CSSProperties}
              className="menu-item border-b border-black/10 py-4 text-4xl font-medium tracking-[-0.045em]"
            >
              {l.label}
            </a>
          ))}
          <Link
            href="/#start"
            onClick={close}
            style={{ "--i": nav.length } as React.CSSProperties}
            className="menu-item mt-10 flex h-14 items-center justify-center bg-[var(--blue)] text-base font-medium text-white"
          >
            Get started
          </Link>
        </nav>
      </dialog>
    </>
  )
}
