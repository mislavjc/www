import { ToolbarButton } from '@ui-sdk/react/toolbar';
import { useEffect, useSyncExternalStore } from 'react';
import { nav } from '../nav';
import { roomSound } from '../roomSound';
import { Icon } from '../ui/Icon';

export function RoomSounds() {
  const on = useSyncExternalStore(roomSound.subscribe, roomSound.enabled);
  useEffect(() => {
    if (!on) return;
    const off = nav.subscribe(roomSound.stopVinyl);
    const arrived = nav.subscribeHere(() => {
      if (nav.here().at === 'record') roomSound.play('vinyl');
    });
    return () => {
      off();
      arrived();
      roomSound.mute();
    };
  }, [on]);
  return (
    <ToolbarButton
      className="room-sound"
      aria-label="Room sounds"
      title={on ? 'Mute room sounds' : 'Enable room sounds'}
      aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => roomSound.toggle(e.nativeEvent)}
    >
      <Icon name={on ? 'sound' : 'muted'} size={16} />
    </ToolbarButton>
  );
}
