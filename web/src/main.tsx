import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { store } from '@/app/store';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { clearAuth, setCredentials } from '@/features/auth/authSlice';
import { setupAxiosInterceptors } from '@/lib/axios';
import { queryClient } from '@/lib/queryClient';
import App from './App';
import './index.css';

setupAxiosInterceptors({
  getAccessToken: () => store.getState().auth.accessToken,
  onRefreshSuccess: (auth) => {
    store.dispatch(
      setCredentials({ accessToken: auth.accessToken, user: auth.user }),
    );
  },
  onAuthFailure: () => {
    store.dispatch(clearAuth());
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
          <ToastContainer />
        </BrowserRouter>
      </QueryClientProvider>
    </Provider>
  </StrictMode>,
);
