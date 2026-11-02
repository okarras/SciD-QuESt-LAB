import { useState, useEffect } from 'react';
import './App.css';
import Header from './components/Header';
import HeroBanner from './components/HeroBanner';
import FeaturesGrid from './components/FeaturesGrid';
import HowItWorks from './components/HowItWorks';
import BenchmarkTeaser from './components/BenchmarkTeaser';
import AiPrompt from './components/AiPrompt';
import CodeExamples from './components/CodeExamples';
import LiveDemo from './components/LiveDemo';
import BenchmarkPage from './benchmark/BenchmarkPage';
import ApiReference from './components/ApiReference';
import Contact from './components/Contact';
import Footer from './components/Footer';

export default function App() {
  const [view, setView] = useState<'landing' | 'demo' | 'benchmark'>('landing');

  // Simple hash router to toggle views
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash;
      if (hash === '#demo') {
        setView('demo');
        window.scrollTo(0, 0);
      } else if (hash.startsWith('#benchmark')) {
        setView('benchmark');
        window.scrollTo(0, 0);
      } else {
        setView('landing');
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigateToDemo = () => {
    window.location.hash = '#demo';
  };

  const navigateToBenchmark = () => {
    window.location.hash = '#benchmark';
  };

  if (view === 'demo') {
    return <LiveDemo onBack={() => { window.location.hash = ''; }} />;
  }

  if (view === 'benchmark') {
    return <BenchmarkPage onTryDemo={navigateToDemo} />;
  }

  return (
    <>
      <Header onTryDemo={navigateToDemo} />
      <main>
        <HeroBanner onTryDemo={navigateToDemo} />
        <FeaturesGrid />
        <HowItWorks />
        <BenchmarkTeaser onOpenBenchmark={navigateToBenchmark} />
        <AiPrompt />
        <CodeExamples />
        <ApiReference />
        <Contact />
      </main>
      <Footer />
    </>
  );
}
