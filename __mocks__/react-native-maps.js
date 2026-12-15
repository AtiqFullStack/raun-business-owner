// Jest stand-in for the native map: react-native-maps ships untranspiled ESM.
const React = require('react');
const { View } = require('react-native');

const MapView = React.forwardRef((props, ref) => {
  React.useImperativeHandle(ref, () => ({ animateToRegion: jest.fn() }));
  return React.createElement(View, { testID: 'map-view', ...props });
});
const Marker = props => React.createElement(View, props);

module.exports = {
  __esModule: true,
  default: MapView,
  Marker,
  PROVIDER_DEFAULT: undefined,
  PROVIDER_GOOGLE: 'google',
};
