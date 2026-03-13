
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { logger } from '../services/loggingService';

interface ErrorBoundaryProps {
  children?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

/**
 * ErrorBoundary class component to catch runtime errors in the component tree.
 */
// Use Component directly to ensure 'props' and 'state' are correctly recognized by TypeScript.
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false
  };

  constructor(props: ErrorBoundaryProps) {
    super(props);
  }

  // Update state so the next render will show the fallback UI
  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  // Log the error to our custom logging service
  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    logger.error('CRASH DE L\'APPLICATION CAPTURÉ PAR LE BOUNDARY', {
      error: error.message,
      componentStack: errorInfo.componentStack
    });
  }

  // Helper to reset application state if a fatal error occurs
  private handleReset = () => {
    if (window.confirm('Voulez-vous réinitialiser les données de l\'application ? Cela peut résoudre le problème mais supprimera vos sites locaux.')) {
      localStorage.clear();
      window.location.reload();
    }
  };

  public render(): ReactNode {
    // Render the fallback UI if an error has occurred
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 text-center">
          <div className="w-24 h-24 bg-orange-50 rounded-[32px] flex items-center justify-center mb-8 shadow-xl shadow-orange-100">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-12 h-12 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          
          <h1 className="text-2xl font-black text-black uppercase tracking-tight mb-2">Une erreur est survenue</h1>
          <p className="text-black/40 text-[10px] font-black uppercase tracking-widest mb-8 leading-relaxed max-w-xs">
            L'application a rencontré une difficulté technique inattendue.
          </p>
          
          <div className="w-full max-w-sm space-y-4">
            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-orange-500 text-white font-black py-5 rounded-2xl shadow-xl shadow-orange-100 uppercase tracking-widest text-[11px] active:scale-95 transition-all"
            >
              Relancer l'application
            </button>
            
            <button 
              onClick={this.handleReset}
              className="w-full bg-black text-white font-black py-5 rounded-2xl uppercase tracking-widest text-[11px] active:scale-95 transition-all shadow-xl"
            >
              Réinitialiser les données
            </button>
          </div>

          <div className="mt-12 text-[9px] text-black/20 font-black uppercase tracking-[0.2em]">
            GI ENERGY SECURE CORE v1.0
          </div>
        </div>
      );
    }

    // Fix: Cast this to any to access props if TypeScript fails to recognize it on the component instance.
    return (this as any).props.children || null;
  }
}

export default ErrorBoundary;
