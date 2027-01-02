import { describe, expect, test } from 'bun:test';
import { optimizedImage } from '../src/lib/imageUrl';
import { cropRect, needsCrop, photoWarning } from '../src/lib/photoCrop';
import { parsePriceInput, priceInputValue } from '../src/lib/priceInput';

describe('price an owner types', () => {
  test('reads Dutch and English notation', () => {
    expect(parsePriceInput('12,50')).toBe(12.5);
    expect(parsePriceInput('€ 38.5')).toBe(38.5);
    expect(parsePriceInput('9')).toBe(9);
  });
  test('empty or 0 removes the price, nonsense is refused', () => {
    expect(parsePriceInput(' ')).toBeNull();
    expect(parsePriceInput('0')).toBeNull();
    for (const bad of ['abc', '-5', '12,505', '1.250,00', '1000']) expect(parsePriceInput(bad)).toBeUndefined();
  });
  test('shows a stored price with a comma', () => {
    expect(priceInputValue(13.75)).toBe('13,75');
    expect(priceInputValue(null)).toBe('');
  });
});

describe('photos', () => {
  test('only square and upright photos ask for a crop', () => {
    expect(needsCrop(1440, 1080)).toBe(false);
    expect(needsCrop(1080, 1080)).toBe(true);
    expect(needsCrop(3024, 4032)).toBe(true);
  });
  test('the crop is 16:9 and stays inside the photo', () => {
    expect(cropRect(3024, 4032, 0)).toEqual({ x: 0, y: 0, width: 3024, height: 1701 });
    const bottom = cropRect(3024, 4032, 100);
    expect(bottom.y + bottom.height).toBe(4032);
  });
  test('stored photos get a fitting warning', () => {
    expect(photoWarning(400, 1080)).toBe('Te smal, wordt onscherp');
    expect(photoWarning(810, 1080)).toBe('Staand, wordt bijgesneden');
    expect(photoWarning(640, 480)).toBe('Te klein, wordt onscherp');
    expect(photoWarning(1440, 1080)).toBeNull();
  });
  test('storage photos are scaled in proportion, never cut into a strip', () => {
    const url = new URL(optimizedImage('https://abc.supabase.co/storage/v1/object/public/restaurant-images/x/1.webp', { width: 400 }));
    expect(url.searchParams.get('resize')).toBe('contain');
    expect(url.searchParams.has('height')).toBe(false);
  });
});
