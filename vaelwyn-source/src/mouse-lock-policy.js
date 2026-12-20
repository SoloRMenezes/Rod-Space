export function mouseLockMode(active,firstPerson) {
  return !active?'inactive':firstPerson?'required':'optional';
}
export function canToggleMouseLock(firstPerson) {
  return !firstPerson;
}
