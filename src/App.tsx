import { Footer } from './components/layout/Footer';
import { Header } from './components/layout/Header';
import { Hero } from './components/sections/Hero';
import { Rules } from './components/sections/Rules';
import { Ritual } from './components/sections/Ritual';
import { Services } from './components/sections/Services';
import { BookingProvider } from './lib/bookingContext';

export default function App() {
  return (
    <BookingProvider>
      <div className="relative min-h-screen overflow-x-hidden bg-ink text-bone selection:bg-wine-glow selection:text-bone">
        <a className="skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>
        <div className="grain-overlay" aria-hidden="true" />
        <Header />
        <main id="conteudo" tabIndex={-1} className="focus:outline-none">
          <Hero />
          <Rules />
          <Services />
          <Ritual />
        </main>
        <Footer />
      </div>
    </BookingProvider>
  );
}