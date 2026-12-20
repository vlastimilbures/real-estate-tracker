// DOM stubs for jsdom tests (#458).

/** A no-op ResizeObserver, which Recharts' ResponsiveContainer needs and jsdom lacks. An
 *  observer already installed is kept. */
export function stubResizeObserver(): void {
  // eslint-disable-next-line no-restricted-syntax -- the one shared stub the rule points to
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

/** Gives every element a measured box, which Recharts needs before it draws anything; jsdom
 *  lays nothing out. Recharts 3.11.3 reads the content box (`clientWidth`/`clientHeight`)
 *  for its first measurement, older releases `getBoundingClientRect()`, so both are
 *  stubbed. Returns a function that restores them. */
export function stubChartBox(width = 480, height = 196): () => void {
  const proto = HTMLElement.prototype;
  const ownRect = Object.getOwnPropertyDescriptor(
    proto,
    "getBoundingClientRect",
  );
  proto.getBoundingClientRect = () =>
    ({
      width,
      height,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
    }) as DOMRect;
  Object.defineProperty(proto, "clientWidth", {
    configurable: true,
    get: () => width,
  });
  Object.defineProperty(proto, "clientHeight", {
    configurable: true,
    get: () => height,
  });
  return () => {
    // The real members live on Element.prototype; dropping the stubs uncovers them.
    if (ownRect) Object.defineProperty(proto, "getBoundingClientRect", ownRect);
    else Reflect.deleteProperty(proto, "getBoundingClientRect");
    Reflect.deleteProperty(proto, "clientWidth");
    Reflect.deleteProperty(proto, "clientHeight");
  };
}
