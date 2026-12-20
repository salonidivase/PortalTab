# PortalTab — Cross-Window Physics Sandbox

Script Wars 2026, Task 03. A two-window physics sandbox built with vanilla HTML, CSS and JavaScript. No third-party libraries.

## Features
- Delta-time physics, flick launching, horizontal handoff
- BroadcastChannel peer discovery and heartbeat timeout
- Glowing portal edges and reset/spawn
- Canvas rendering and responsive layout

## Setup
Serve this folder using a local HTTP server (for example VS Code Live Server), or deploy on GitHub Pages, Vercel or Netlify. Open the same URL in two separate windows of the same browser profile. Use HTTPS or localhost for crypto.randomUUID(). Place windows side by side with edges close together. Wait for Connected, then drag and release the ball towards the glowing edge. Close one window to test heartbeat cleanup. Browser chrome offsets are estimated and can vary by browser.

## Question 1: Handoff values
In transferBall(), the HANDOFF message contains sender, type, target, transferId, x (entry position in the receiver), screenY, vx and vy. The sender calculates screenY = local.y + ball.y. The receiver subtracts its own viewport origin: y = msg.screenY - bounds.y. This compensates for different window heights on the desktop. Velocity components preserve speed and direction. getWindowBounds() estimates browser chrome offsets.

## Question 2: Preventing duplicate handoffs
In updatePhysics(), a ball crossing a horizontal edge calls transferBall(). It prepares the outgoing state and sets ball = null before sending. Subsequent animation frames skip physics when ball is null. Only the targeted window accepts the message; the receiver also checks transferId against lastTransfer to ignore a repeated handoff.

## Heartbeat
Presence is sent every 400 ms. After 1500 ms without a heartbeat, updatePortalStatus() disables the portal. A normal close sends GOODBYE and cleans up timers, animation and channel.

## Screenshots
Add your own screenshots of the connected windows and a handoff here before submission.
![alt text](image.png)
![alt text](image-1.png)
## Deployment
Publish the files in a public GitHub repository and deploy the static site. Submit the repository URL and live demo URL separately on the event website.

## Controls update
Drag anywhere on the canvas and release to launch the ball in the drag direction. If the window is empty, dragging spawns a ball at the pointer and clears the other window. Reset creates a stationary ball in the current window. To test handoff, drag horizontally toward the glowing edge. Only one ball is active at a time.

## Portal alignment update
The portal now works across horizontal gaps between windows. The HUD identifies the active side. Windows must overlap vertically; if a ball hits outside the receiver's vertical range, its entry position is clamped to the receiver's viewport. For exact vertical alignment, place windows at the same height and flick horizontally near their middle. Browser geometry is estimated. Use two windows of the same browser profile at the same origin. Drag horizontally on the canvas and release. Test the actual handoff before submission.
