// Requirements: IKI-51-R17, IKI-30-R8
import { describe, expect, it } from 'vitest';
import { findDemoLeftovers, findStaticHostProblems, quotedTexts } from './production.mjs';

describe('quotedTexts', () => {
  it('reads the sample texts out of a source file', () => {
    const source = "export const sampleTexts = { love: ['Long walks with no plan', 'Old maps'], good: ['Fixing everyone\\'s wifi'] };";
    expect(quotedTexts(source)).toEqual(['Long walks with no plan', 'Old maps', "Fixing everyone's wifi"]);
  });
});

describe('findDemoLeftovers', () => {
  const samples = ['Long walks with no plan', 'Old maps'];

  it('finds nothing in a build that has only the game', () => {
    const files = [{ name: 'assets/index-abc.js', text: 'const a="Sort your cards";' }, { name: 'assets/RoomView-def.js', text: 'export{}' }];
    expect(findDemoLeftovers(files, samples)).toEqual([]);
  });

  it('names a file that holds what the simulated players write (IKI-51-R17)', () => {
    const files = [{ name: 'assets/index-abc.js', text: 'const t=["Long walks with no plan"];' }];
    expect(findDemoLeftovers(files, samples)).toEqual(['assets/index-abc.js holds a sample text of the simulated players: "Long walks with no plan"']);
  });

  it('names a file of the gallery, the style guide or the demo controls (IKI-51-R17)', () => {
    const files = ['assets/GalleryView-1.js', 'assets/GalleryScreenView-2.js', 'assets/StyleGuideView-3.css', 'assets/DemoPanel-4.js', 'assets/demoMatchServer-5.js']
      .map((name) => ({ name, text: '' }));
    expect(findDemoLeftovers(files, samples)).toHaveLength(5);
    expect(findDemoLeftovers(files, samples)[0]).toBe('assets/GalleryView-1.js is part of the gallery or of demo mode');
  });

  it('does not take the page that says a route does not exist for the gallery', () => {
    expect(findDemoLeftovers([{ name: 'assets/NotFoundView-1.js', text: '' }], samples)).toEqual([]);
  });
});

describe('findStaticHostProblems', () => {
  const good = JSON.stringify({ navigationFallback: { rewrite: '/index.html', exclude: ['/assets/*'] } });

  it('accepts a build whose routes all fall back to the page (IKI-30-R8)', () => {
    expect(findStaticHostProblems(['index.html', 'staticwebapp.config.json', 'assets/index-abc.js'], good)).toEqual([]);
  });

  it('says when the page or the fallback is missing (IKI-30-R8)', () => {
    expect(findStaticHostProblems(['assets/index-abc.js'], null)).toEqual(['index.html is missing', 'staticwebapp.config.json is missing']);
    expect(findStaticHostProblems(['index.html', 'staticwebapp.config.json'], '{}')).toEqual(['staticwebapp.config.json does not send unknown routes to /index.html']);
    expect(findStaticHostProblems(['index.html', 'staticwebapp.config.json'], JSON.stringify({ navigationFallback: { rewrite: '/index.html' } })))
      .toEqual(['staticwebapp.config.json must not send requests for /assets/* to the page']);
  });
});
