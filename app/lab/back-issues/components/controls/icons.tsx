import { IconArrowCornerDownLeft } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowCornerDownLeft';
import { IconArrowRotateCounterClockwise } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconArrowRotateCounterClockwise';
import { IconBook } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconBook';
import { IconBookmark } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconBookmark';
import { IconBooks } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconBooks';
import { IconBrush } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconBrush';
import { IconCalendar1 } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCalendar1';
import { IconChainLink1 } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconChainLink1';
import { IconCheckmark1Small } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCheckmark1Small';
import { IconColorPalette } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconColorPalette';
import { IconCrossSmall } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconCrossSmall';
import { IconHashtag } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconHashtag';
import { IconMagnifyingGlass } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconMagnifyingGlass';
import { IconPencil } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconPencil';
import { IconPlusSmall } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconPlusSmall';
import { IconShuffle } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconShuffle';
import { IconStar } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconStar';
import { IconText1 } from '@central-icons-react/square-outlined-radius-0-stroke-1.5/IconText1';

import type { Field } from '../../lib/filters';

type IconProps = { className?: string };

const base = { size: 14, ariaHidden: true } as const;

const FIELD_ICONS = {
  run: IconBooks,
  decade: IconCalendar1,
  colour: IconColorPalette,
  artist: IconBrush,
  writer: IconPencil,
  story: IconText1,
  read: IconBook,
  month: IconCalendar1,
  first: IconStar,
} satisfies Record<Field, unknown>;

export const FieldIcon = ({
  field,
  className,
}: IconProps & { field: Field }) => {
  const Icon = FIELD_ICONS[field];
  return <Icon {...base} className={className} />;
};

export const Check = (p: IconProps) => <IconCheckmark1Small {...base} {...p} />;
export const Cross = (p: IconProps) => <IconCrossSmall {...base} {...p} />;
export const Plus = (p: IconProps) => <IconPlusSmall {...base} {...p} />;
export const Search = (p: IconProps & { size?: number }) => (
  <IconMagnifyingGlass {...base} {...p} />
);
export const Link = (p: IconProps) => <IconChainLink1 {...base} {...p} />;
export const Bookmark = (p: IconProps) => <IconBookmark {...base} {...p} />;
export const Shuffle = (p: IconProps) => <IconShuffle {...base} {...p} />;
export const Hash = (p: IconProps) => <IconHashtag {...base} {...p} />;
export const Recent = (p: IconProps) => (
  <IconArrowRotateCounterClockwise {...base} {...p} />
);
export const Return = (p: IconProps) => (
  <IconArrowCornerDownLeft {...base} {...p} />
);
