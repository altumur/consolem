import { Fragment } from "react";

/** Что не так с правилом: красной полосой, каждое — с новой строки. */
export function Problems({ list }: { list: readonly string[] }) {
  if (!list.length) return null;
  return (
    <div className="nt err" role="status">
      {list.map((text, i) => (
        <Fragment key={text}>
          {i > 0 && <br />}
          {text}
        </Fragment>
      ))}
    </div>
  );
}
