import { render, screen } from '@testing-library/react';
import App from './App';

// Mock fetch globally
global.fetch = jest.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ users: [], products: [] }),
  })
);

test('renders DevOps Demo app without crashing', async () => {
  render(<App />);
  // The sidebar should always show the app title
  const title = await screen.findByText(/DevOps Demo/i);
  expect(title).toBeInTheDocument();
});

test('renders navigation links', async () => {
  render(<App />);
  expect(await screen.findByText(/Dashboard/i)).toBeInTheDocument();
  expect(await screen.findByText(/Users/i)).toBeInTheDocument();
  expect(await screen.findByText(/Products/i)).toBeInTheDocument();
});
