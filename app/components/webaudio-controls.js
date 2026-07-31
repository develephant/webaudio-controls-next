'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Waits for a custom element to be defined using the native
 * customElements.whenDefined() API. Falls back to false in SSR.
 */
function waitForCustomElement(tagName) {
  if (typeof window === 'undefined' || !window.customElements) {
    return Promise.resolve(false);
  }
  return window.customElements.whenDefined(tagName).then(() => true);
}

function useWebAudioControl(tagName) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    waitForCustomElement(tagName).then((isReady) => {
      if (active) setReady(isReady);
    });

    return () => {
      active = false;
    };
  }, [tagName]);

  return ready;
}

/**
 * Core hook that manages the lifecycle of a webaudio-controls custom element.
 *
 * Design notes:
 * - The DOM element is created once when the custom element is registered and
 *   is only recreated when structural attributes (min, max, colors, etc.) change.
 * - The `value` prop is synced imperatively via a separate effect so that turning
 *   a knob does not tear down and rebuild the DOM element on every change.
 * - The `onChange` callback is held in a ref so that event listeners never need
 *   to be re-attached when the parent re-renders with a new inline function.
 */
function useControlElement(tagName, options = {}) {
  const { value, min, max, step, width, height, diameter, colors, direction, type, onChange } = options;
  const containerRef = useRef(null);
  const elementRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const ready = useWebAudioControl(tagName);

  // Keep the callback ref current without triggering any effects.
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Create the element once. Structural attrs (min, max, colors, etc.) are set
  // here and only change when this effect re-runs. Initial value is also applied.
  useEffect(() => {
    if (!ready || !containerRef.current || typeof window === 'undefined') {
      return undefined;
    }

    const element = document.createElement(tagName);

    if (min !== undefined) element.setAttribute('min', String(min));
    if (max !== undefined) element.setAttribute('max', String(max));
    if (step !== undefined) element.setAttribute('step', String(step));
    if (width !== undefined) element.setAttribute('width', String(width));
    if (height !== undefined) element.setAttribute('height', String(height));
    if (diameter !== undefined) element.setAttribute('diameter', String(diameter));
    if (colors !== undefined) element.setAttribute('colors', colors);
    if (direction !== undefined) element.setAttribute('direction', direction);
    if (type !== undefined) element.setAttribute('type', type);
    // Set the attribute BEFORE connect so connectedCallback reads it via getAttr().
    // Do NOT set element.value here — doing so stamps an own data property that
    // prevents connectedCallback's Object.defineProperty guard from installing
    // the proper getter/setter, breaking all subsequent value reads and writes.
    if (value !== undefined) {
      element.setAttribute('value', String(value));
    }

    const handleInput = (event) => {
      const cb = onChangeRef.current;
      if (!cb) return;
      // Prefer the event target's value; fall back to the element ref.
      const v = event?.target?.value ?? elementRef.current?.value;
      if (v === undefined || v === null) return;
      cb(v);
    };

    element.addEventListener('input', handleInput);
    element.addEventListener('change', handleInput);

    containerRef.current.innerHTML = '';
    // appendChild triggers connectedCallback, which installs the value getter/setter.
    containerRef.current.appendChild(element);
    elementRef.current = element;

    // NOW the getter/setter exists — safe to use the property form.
    if (value !== undefined) {
      element.value = value;
    }

    return () => {
      element.removeEventListener('input', handleInput);
      element.removeEventListener('change', handleInput);
      if (containerRef.current) containerRef.current.innerHTML = '';
      elementRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tagName, min, max, step, width, height, diameter, colors, direction, type]);

  // Sync controlled value changes to the existing element without recreating it.
  useEffect(() => {
    const element = elementRef.current;
    if (!element || value === undefined) return;
    element.value = value;
    element.setAttribute('value', String(value));
  }, [value]);

  return { containerRef, elementRef, ready };
}

export function Knob({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  formatValue,
  suffix = '',
  diameter = 72,
  colors = '#7c93ff;#0f172a;#f8fafc',
  className = '',
}) {
  const handleChange = useCallback(
    (nextValue) => {
      if (!onChange) return;
      const n = Number(nextValue);
      onChange(Number.isFinite(n) ? n : value);
    },
    [onChange, value],
  );

  const { containerRef, ready } = useControlElement('webaudio-knob', {
    value,
    min,
    max,
    step,
    diameter,
    colors,
    onChange: handleChange,
  });

  const displayValue = useMemo(() => {
    if (formatValue) return formatValue(value);
    return `${value}${suffix}`;
  }, [formatValue, suffix, value]);

  return (
    <div className={`flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] ${className}`.trim()}>
      <div className="flex flex-col items-center gap-2">
        {ready ? (
          <div ref={containerRef} className="flex items-center justify-center" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/10 bg-slate-950/70 text-[11px] uppercase tracking-[0.35em] text-slate-400">
            loading
          </div>
        )}
        <span className="text-[11px] uppercase tracking-[0.35em] text-slate-400">{label}</span>
      </div>
      <div className="text-center">
        <div className="text-lg font-semibold text-white">{displayValue}</div>
      </div>
    </div>
  );
}
Knob.displayName = 'Knob';

export function Switch({
  label,
  value,
  onChange,
  width = 56,
  height = 56,
  colors = '#7c93ff;#0f172a;#f8fafc',
  className = '',
  type = 'toggle',
}) {
  const handleChange = useCallback(
    (nextValue) => {
      if (!onChange) return;
      // webaudio-switch emits "0" or "1" as strings; coerce to number.
      const n = Number(nextValue);
      onChange(Number.isFinite(n) ? n : nextValue);
    },
    [onChange],
  );

  const { containerRef, ready } = useControlElement('webaudio-switch', {
    value,
    width,
    height,
    colors,
    type,
    onChange: handleChange,
  });

  return (
    <div className={`flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] ${className}`.trim()}>
      <div className="flex flex-col items-center gap-2">
        {ready ? (
          <div ref={containerRef} className="flex items-center justify-center" />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/10 bg-slate-950/70 text-[11px] uppercase tracking-[0.35em] text-slate-400">
            wait
          </div>
        )}
        <span className="text-[11px] uppercase tracking-[0.35em] text-slate-400">{label}</span>
      </div>
    </div>
  );
}
Switch.displayName = 'Switch';

export function Fader({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  direction = 'vert',
  width,
  height,
  colors = '#7c93ff;#0f172a;#f8fafc',
  className = '',
}) {
  const isHoriz = direction === 'horiz';
  const w = width  ?? (isHoriz ? 170 : 72);
  const h = height ?? (isHoriz ? 28  : 140);

  const handleChange = useCallback(
    (nextValue) => {
      if (!onChange) return;
      const n = Number(nextValue);
      onChange(Number.isFinite(n) ? n : value);
    },
    [onChange, value],
  );

  const { containerRef, ready } = useControlElement('webaudio-slider', {
    value,
    min,
    max,
    step,
    width: w,
    height: h,
    colors,
    direction,
    onChange: handleChange,
  });

  return (
    <div
      className={`flex ${isHoriz ? 'flex-row items-center gap-3' : 'flex-col items-center gap-3'} rounded-2xl border border-white/10 bg-slate-900/70 p-4 shadow-[0_0_0_1px_rgba(255,255,255,0.04)] ${className}`.trim()}
    >
      {isHoriz && (
        <span className="shrink-0 text-[11px] uppercase tracking-[0.35em] text-slate-400">{label}</span>
      )}
      <div className="flex items-center justify-center">
        {ready ? (
          <div ref={containerRef} className="flex items-center justify-center" />
        ) : (
          <div
            className={`flex items-center justify-center rounded-full border border-white/10 bg-slate-950/70 text-[11px] uppercase tracking-[0.35em] text-slate-400 ${isHoriz ? 'h-7 w-44' : 'h-28 w-16'}`}
          >
            wait
          </div>
        )}
      </div>
      {!isHoriz && (
        <span className="text-[11px] uppercase tracking-[0.35em] text-slate-400">{label}</span>
      )}
    </div>
  );
}
Fader.displayName = 'Fader';

