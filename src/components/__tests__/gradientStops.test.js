import { stopColorProps } from '../ui';

test('rgba stop colours become an opaque colour plus an opacity, so Android keeps fades see-through', () => {
  expect(stopColorProps('rgba(0,0,0,0)')).toEqual({ stopColor: 'rgb(0,0,0)', stopOpacity: 0 });
  expect(stopColorProps('rgba(255, 77, 122, 0.35)')).toEqual({ stopColor: 'rgb(255,77,122)', stopOpacity: 0.35 });
  expect(stopColorProps('#FF4D7A')).toEqual({ stopColor: '#FF4D7A', stopOpacity: 1 });
});
