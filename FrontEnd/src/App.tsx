import { useEffect } from "react";
import { gapi } from "gapi-script";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./context/AuthContext";
import { AppProvider } from "./context/AppContext";
import AppRoutes from "./AppRoutes";
import { initializeAppSettings } from "@/lib/utils";

const queryClient = new QueryClient();

const App = () => {
  // Add this useEffect for Google API initialization
useEffect(() => {
  const initGoogleAPI = async () => {
    try {
      // Load the Google API client
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://apis.google.com/js/api.js';
        script.onload = () => resolve();
        script.onerror = () => reject(new Error('Failed to load Google API'));
        document.body.appendChild(script);
      });

      // Initialize the API
      window.gapi.load('client:auth2', {
        callback: () => {
          window.gapi.client.init({
            apiKey: process.env.REACT_APP_GOOGLE_API_KEY,
            clientId: process.env.REACT_APP_GOOGLE_CLIENT_ID,
            discoveryDocs: ['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest'],
            scope: 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/drive.file'
          }).then(() => {
            console.log('Google API initialized successfully');
          }).catch((error: Error) => {
            console.error('Google API initialization failed:', error);
          });
        },
        onerror: () => {
          console.error('Failed to load Google API client');
        },
        timeout: 5000,
        ontimeout: () => {
          console.error('Google API client loading timeout');
        }
      });
    } catch (error) {
      console.error('Failed to initialize Google API:', error);
    }
  };

  initGoogleAPI();
}, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <AppProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <AppRoutes />
          </TooltipProvider>
        </AppProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;