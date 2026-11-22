import { describe, expect, test } from 'vitest';
import { isPlatformUrl, parseProductLink } from './links';

describe('parseProductLink', () => {
  test('reads Shopee name-i.shop.item links', () => {
    expect(parseProductLink('https://shopee.sg/Apple-AirPods-Pro-i.52377417.21718470373?sp_atk=abc'))
      .toEqual({ platform: 'shopee', externalId: '52377417.21718470373' });
  });

  test('reads Shopee /product/shop/item links', () => {
    expect(parseProductLink('https://shopee.sg/product/52377417/21718470373'))
      .toEqual({ platform: 'shopee', externalId: '52377417.21718470373' });
  });

  test('reads Lazada product links', () => {
    expect(parseProductLink('https://www.lazada.sg/products/dyson-v12-i2934811234-s20345678901.html?spm=a2o42'))
      .toEqual({ platform: 'lazada', externalId: '2934811234' });
  });

  test('reads Amazon.sg ASINs from /dp/ and /gp/product/ links', () => {
    expect(parseProductLink('https://www.amazon.sg/Apple-AirPods/dp/B0CHWRXH8B/ref=sr_1_1'))
      .toEqual({ platform: 'amazon', externalId: 'B0CHWRXH8B' });
    expect(parseProductLink('https://www.amazon.sg/gp/product/B0CHWRXH8B'))
      .toEqual({ platform: 'amazon', externalId: 'B0CHWRXH8B' });
  });

  test('reads Taobao item ids', () => {
    expect(parseProductLink('https://item.taobao.com/item.htm?spm=a1z10&id=689123456789'))
      .toEqual({ platform: 'taobao', externalId: '689123456789' });
  });

  test('reads Qoo10 item links', () => {
    expect(parseProductLink('https://www.qoo10.sg/item/LANEIGE-LIP-SLEEPING-MASK/123456789'))
      .toEqual({ platform: 'qoo10', externalId: '123456789' });
  });

  test('flags share short links it cannot read without opening them', () => {
    expect(parseProductLink('https://shp.ee/abc123')).toEqual({ platform: 'shopee', shortLink: true });
    expect(parseProductLink('https://s.lazada.sg/s.xyz')).toEqual({ platform: 'lazada', shortLink: true });
  });

  test('finds the link inside pasted share text', () => {
    expect(parseProductLink('Check this out! https://shopee.sg/x-i.1.2 cheap'))
      .toEqual({ platform: 'shopee', externalId: '1.2' });
  });

  test('returns null for other sites and plain text', () => {
    expect(parseProductLink('https://example.com/i.1.2')).toBeNull();
    expect(parseProductLink('airpods pro')).toBeNull();
  });

  test('does not trust look-alike domains', () => {
    expect(parseProductLink('https://shopee.sg.evil.com/x-i.1.2')).toBeNull();
  });
});

describe('isPlatformUrl', () => {
  test('accepts https links on supported platforms, including subdomains', () => {
    expect(isPlatformUrl('https://shopee.sg/m/voucher')).toBe('shopee');
    expect(isPlatformUrl('https://www.lazada.sg/')).toBe('lazada');
    expect(isPlatformUrl('https://shp.ee/abc')).toBe('shopee');
  });

  test('rejects other sites, look-alikes and non-https schemes', () => {
    expect(isPlatformUrl('https://example.com/')).toBeNull();
    expect(isPlatformUrl('https://shopee.sg.evil.com/')).toBeNull();
    expect(isPlatformUrl('http://shopee.sg/')).toBeNull();
    expect(isPlatformUrl('javascript:alert(1)')).toBeNull();
    expect(isPlatformUrl('not a url')).toBeNull();
  });
});
