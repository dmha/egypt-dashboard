import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserStore } from './model/storage';
import './styles.css';
import { App } from './ui/App';

const store = new BrowserStore();

void store.load().then((saved) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App store={store} saved={saved} />
    </StrictMode>,
  );
});
