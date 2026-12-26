import { useEffect, useRef } from 'react';

import type { MoveVideoProps } from './MoveVideo';

/** 動きの動画（Web の確認用）。iPhone では MoveVideo.tsx を使う */
export function MoveVideo({ clip, loopFrom, paused, resetKey }: MoveVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.currentTime = 0;
  }, [resetKey]);
  useEffect(() => {
    if (paused) ref.current?.pause();
    else ref.current?.play().catch(() => {});
  }, [paused, clip]);
  const asset = clip as unknown as string | { uri: string };
  return (
    <video
      ref={ref}
      src={typeof asset === 'string' ? asset : asset.uri}
      muted
      playsInline
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      onEnded={(e) => {
        e.currentTarget.currentTime = loopFrom;
        void e.currentTarget.play().catch(() => {});
      }}
    />
  );
}
