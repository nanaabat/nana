import * as React from "react";

export function Button(
  props: React.ButtonHTMLAttributes<HTMLButtonElement>
) {
  return (
    <button className="px-3 py-2 rounded-xl" {...props} />
  );
}
