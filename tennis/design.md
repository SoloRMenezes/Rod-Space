# Game Yard reference and current implementation

Visual target: the Motion Sports home and tennis setup screenshots supplied by the user. The home uses flat yard layers with a rendered character preview; gameplay keeps its 3D renderer.

Home controls use the reference artwork stored in `art/`. The source is recorded in `art/SOURCE.md`. Profile, side controls and the selected-game tile scale with the viewport. The Play button and game selection remain real controls. Portrait layouts preserve the aspect of the yard and retain the menu.

Store, Locker, Free Coins, Missions, Invite and Party open inside the lobby. Coins, unlocked looks, selected character, selected game and local player mode persist on the device. Daily rewards cannot be collected twice on the same local calendar day. Adding the second player renders the second character, changes the selected-game badge and turns the split-screen button into the single-player action.

Online camera matches are not connected in this build. The Online panel states that limitation and offers local play. Invite shares the game page and explicitly does not claim to create an online room. Tennis and Beat Saber retain their existing gameplay and camera tracking; their setup and HUD visual treatment now follows the violet, white, blue and yellow home controls. Full gameplay parity with the reference has not been achieved.

Energy 3, rhythm 3, motion 1. No perpetual animation. Keyboard focus, Escape dismissal, camera loading, error and disabled states remain visible.
