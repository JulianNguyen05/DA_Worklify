
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import './theme'; // áp dụng giao diện sáng/tối đã lưu (xem src/theme/index.js)

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <App />
    </React.StrictMode>
);
