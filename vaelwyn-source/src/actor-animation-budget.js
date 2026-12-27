// Distant ambient actors need fewer skeleton updates. Gameplay still updates every frame.
export function animationStep(state,dt,distantAmbient) {
  const debt=(state.animationDebt||0)+dt;
  if(!distantAmbient) {
    state.animationDebt=0;
    state.animationWait=0;
    return debt;
  }
  if(state.animationWait==null) state.animationWait=(state.phase||0)/(Math.PI*2)/20;
  state.animationDebt=debt;
  state.animationWait-=dt;
  if(state.animationWait>1e-9) return 0;
  state.animationDebt=0;
  state.animationWait=1/20;
  return debt;
}
