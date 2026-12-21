jest.mock(
  'lucide-react-native',
  () =>
    new Proxy({}, { get: (_, k) => (k === '__esModule' ? true : () => null) }),
);
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => null),
  setItem: jest.fn(async () => undefined),
  removeItem: jest.fn(async () => undefined),
}));

import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import ConfirmDialog from '../src/components/ConfirmDialog';
import {
  confirm,
  confirmThen,
  notice,
  useConfirm,
} from '../src/store/useConfirm';

let tree: ReactTestRenderer.ReactTestRenderer;
const texts = () =>
  tree.root.findAllByType(Text).map(n => String(n.props.children));
const tap = (label: string) =>
  act(async () => {
    tree.root
      .findAll(n => n.props.accessibilityRole === 'button' && n.props.onPress)
      .find(n => n.findAllByType(Text).some(x => x.props.children === label))!
      .props.onPress();
  });

beforeEach(async () => {
  await act(async () => {
    tree = ReactTestRenderer.create(<ConfirmDialog />);
  });
});
afterEach(() => {
  act(() => useConfirm.getState().answer(false));
  act(() => tree.unmount());
});

test('shows the question and resolves true on the main button', async () => {
  let answer: Promise<boolean> | undefined;
  await act(async () => {
    answer = confirm({
      title: 'Archive',
      message: 'Customers can no longer earn on this card.',
      confirmLabel: 'Archive',
      tone: 'danger',
    });
  });
  expect(texts()).toEqual(
    expect.arrayContaining([
      'Archive',
      'Customers can no longer earn on this card.',
      'Cancel',
    ]),
  );
  await tap('Archive');
  await expect(answer).resolves.toBe(true);
  expect(useConfirm.getState().request).toBeNull();
});

test('cancel does not run the step', async () => {
  const onYes = jest.fn();
  await act(async () =>
    confirmThen({ title: 'Remove', confirmLabel: 'Remove' }, onYes),
  );
  await tap('Cancel');
  expect(onYes).not.toHaveBeenCalled();
});

test('a notice has one button', async () => {
  let answer: Promise<boolean> | undefined;
  await act(async () => {
    answer = notice('Documents missing', 'Upload all documents first.');
  });
  expect(texts()).not.toContain('Cancel');
  await tap('OK');
  await expect(answer).resolves.toBe(true);
});

test('a new question cancels one still open', async () => {
  let first: Promise<boolean> | undefined;
  await act(async () => {
    first = confirm({ title: 'First' });
    confirm({ title: 'Second' });
  });
  await expect(first).resolves.toBe(false);
  expect(useConfirm.getState().request?.title).toBe('Second');
});
