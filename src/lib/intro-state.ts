/** 起動演出が終わったか（チュートリアルの案内を演出の上に重ねないため） */
let done = false;
const listeners = new Set<() => void>();

export function markIntroDone() {
  if (done) return;
  done = true;
  listeners.forEach((f) => f());
  listeners.clear();
}

export function onIntroDone(f: () => void): () => void {
  if (done) {
    f();
    return () => {};
  }
  listeners.add(f);
  return () => listeners.delete(f);
}
