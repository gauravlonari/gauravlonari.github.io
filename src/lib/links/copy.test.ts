import { describe, expect, it, vi } from 'vitest';
import { copyText } from './copy';

describe('copyText', () => {
  it('uses the clipboard when it works', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    const execCopy = vi.fn();
    expect(await copyText('a@b.co', { clipboard: { writeText }, execCopy })).toBe('copied');
    expect(execCopy).not.toHaveBeenCalled();
  });

  it('falls back to the older copy command when the clipboard is missing or refuses', async () => {
    const execCopy = vi.fn().mockReturnValue(true);
    expect(await copyText('a@b.co', { clipboard: undefined, execCopy })).toBe('copied');
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    expect(await copyText('a@b.co', { clipboard: { writeText }, execCopy })).toBe('copied');
    expect(execCopy).toHaveBeenCalledWith('a@b.co');
  });

  it('says to show the text when nothing can copy', async () => {
    const execCopy = vi.fn(() => {
      throw new Error('no');
    });
    expect(await copyText('a@b.co', { clipboard: undefined, execCopy })).toBe('shown');
    expect(await copyText('a@b.co', { clipboard: undefined, execCopy: () => false })).toBe('shown');
  });
});
