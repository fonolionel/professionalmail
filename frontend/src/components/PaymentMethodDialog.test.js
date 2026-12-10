import { fireEvent, render, screen } from '@testing-library/react';
import PaymentMethodDialog from './PaymentMethodDialog';

test('shows SasPay and PayPal choices and calls the selected provider', () => {
  const onSelectSasPay = jest.fn();
  const onSelectPayPal = jest.fn();

  render(
    <PaymentMethodDialog
      language="en"
      onClose={jest.fn()}
      onSelectSasPay={onSelectSasPay}
      onSelectPayPal={onSelectPayPal}
    />,
  );

  expect(screen.getByRole('dialog', { name: 'Choose a payment method' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'SasPay' }));
  expect(onSelectSasPay).toHaveBeenCalledTimes(1);
  expect(onSelectPayPal).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'PayPal' }));
  expect(onSelectPayPal).toHaveBeenCalledTimes(1);
});

test('localizes the payment chooser in French', () => {
  render(
    <PaymentMethodDialog
      language="fr"
      onClose={jest.fn()}
      onSelectSasPay={jest.fn()}
      onSelectPayPal={jest.fn()}
    />,
  );

  expect(screen.getByRole('dialog', { name: 'Choisissez un moyen de paiement' })).toBeInTheDocument();
});
