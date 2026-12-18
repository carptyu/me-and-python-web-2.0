import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { startVersionCheck } from './versionCheck';
// 字型自架（不從 Google Fonts 載入，避免訪客 IP 傳到 Google）
// 宙黑體 Zev Hei TC（OFL-1.1 授權，可網頁嵌入）：可變字重、依 unicode-range 分片，只下載頁面用到的字
import '@chiron-fonts/zev-hei-tc-webfont/css/zevheitc_n.css';
import '@fontsource/geist-mono/600.css';
import './styles.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

startVersionCheck();
