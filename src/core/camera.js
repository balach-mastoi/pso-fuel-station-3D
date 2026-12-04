/* Camera ownership. Exactly one system drives the camera at a time:
   'player' (walk/drive views), 'drone', 'tour', 'journey', 'attract', 'title'.
   request() returns true if granted; higher priority preempts; release()
   returns control to the previous owner. */
export function createCameraRig(bus) {
  const stack = [{ owner: 'player', prio: 0 }];
  const rig = {
    get owner() { return stack[stack.length - 1].owner; },
    is(owner) { return rig.owner === owner; },
    request(owner, prio = 10) {
      const top = stack[stack.length - 1];
      if (top.owner === owner) return true;
      if (prio < top.prio) return false;
      const i = stack.findIndex(s => s.owner === owner); if (i > 0) stack.splice(i, 1);
      stack.push({ owner, prio }); bus.emit('camera:view', { owner }); return true;
    },
    release(owner) {
      const i = stack.findIndex(s => s.owner === owner); if (i > 0) stack.splice(i, 1);
      bus.emit('camera:view', { owner: rig.owner });
    },
  };
  return rig;
}
