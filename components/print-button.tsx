"use client";

import { Icon } from "./icons";

export function PrintButton() {
  return <button type="button" className="button secondary" onClick={() => window.print()}><Icon name="print" size={18} /> Print</button>;
}
