'use client';

import {
  createFocusRecovery,
  createRovingFocus,
  definePrimitive,
} from '@ui-sdk/core';
import { createParts } from '@ui-sdk/react/primitive';

type ItemProps = { value: string; index: number };

/**
 * The filter bar's chip row: one Tab stop (createRovingFocus), ←/→ between
 * chips and + Filter, Home/End to the ends, and when a chip goes away focus
 * lands on the one that took its place (createFocusRecovery), never on the
 * page top.
 */
const chipRow = definePrimitive({
  name: 'bi-chip-row',
  state: () => ({ focused: null as string | null }),
  api: (context) => {
    const roving = createRovingFocus<{ focused: string | null }, ItemProps>(
      context,
      {
        slot: 'item',
        key: 'focused',
        orientation: () => 'horizontal',
      },
    );
    const recovery = createFocusRecovery<ItemProps>({
      fallback: (lost) => {
        const items = roving.items();
        return (items[lost.props.index] ?? items.at(-1))?.el;
      },
    });
    return { roving, recovery };
  },
  slots: (slot) => ({
    root: slot({
      attrs: () => ({ role: 'toolbar', 'aria-orientation': 'horizontal' }),
    }),
    item: slot<ItemProps>({
      props: { value: 'string', index: 'number' },
      attrs: (state, part) => ({
        type: 'button',
        tabindex: part.api.roving.tabIndex(state, part),
      }),
      on: {
        keydown: (event, { el, api }) => {
          if (el) api.roving.keydown(event, el);
        },
      },
      bind: (el, part) => {
        const unbindFocus = part.api.roving.bind(el, part);
        const unbindRecovery = part.api.recovery.bind(el, part);
        return () => {
          unbindFocus();
          unbindRecovery();
        };
      },
    }),
  }),
});

export const { Root: ChipRow, Item: ChipItem } = createParts(chipRow, {
  root: 'div',
  item: 'button',
});
