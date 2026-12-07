import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';
import Footer from './Footer.jsx';

// Shared shell for every route: sticky navbar on top, footer at the bottom,
// and whichever page matched the current route rendered in between via
// <Outlet />. Keeping this separate from App.jsx means each page component
// only has to worry about its own content, not the surrounding chrome.
function Layout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

export default Layout;
