// Stands where the demo stand-in would be in the build for the public address, which is made with demo mode off
// (IKI-51-R17). vite.config.ts puts this file in place of demoMatchServer.ts for that build, so that the stand-in
// and the simulated players are not in it. Nothing ever makes one: the composition only does so in demo mode.
export class DemoMatchServer {
  constructor() {
    throw new Error('Demo mode is not part of this build.');
  }
}
