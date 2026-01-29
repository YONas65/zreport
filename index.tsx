
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';

console.log("Z-Manager Pro: Application initializing...");

const rootElement = document.getElementById('root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
} else {
  console.error("Z-Manager Pro: Root element not found.");
}
