// Touch clicks can be delayed or suppressed when other fingers are down.
export function bindTouchPress(button,press) {
  let touchPending=false;
  button.addEventListener('pointerdown',event=>{
    if(event.pointerType!=='touch'){touchPending=false;return;}
    event.preventDefault();
    touchPending=true;
    press(event);
  });
  button.addEventListener('click',event=>{
    if(event.pointerType==='touch' || event.detail && touchPending){touchPending=false;return;}
    press(event);
  });
}
