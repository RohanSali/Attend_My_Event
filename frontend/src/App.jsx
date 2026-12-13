import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { useAuth } from "./contexts/AuthContext";
import { useRouter } from "./contexts/RouterContext";
import { useGeolocation } from "./hooks/useGeolocation";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import LandingPage from "./components/LandingPage";
import DashboardPage from "./components/DashboardPage";
import SubscriptionPage from "./components/SubscriptionPage";
import AdminPanelPage from "./components/AdminPanelPage";
import SharedEventPage from "./components/SharedEventPage";
import HostEventModal from "./components/HostEventModal";
import ShareEventModal from "./components/ShareEventModal";

function App() {
  const { user, loading } = useAuth();
  const { pathname, navigate } = useRouter();
  const { coords: userCoords, isExact: isExactLocation } = useGeolocation();

  const [isHostModalOpen, setIsHostModalOpen] = useState(false);
  const [newlyHostedEvent, setNewlyHostedEvent] = useState(null);
  const [toastMessage, setToastMessage] = useState("");

  function showToast(msg) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4200);
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#f6f8fb]">
        <div className="grid size-12 place-items-center rounded-[14px_14px_14px_4px] bg-[#2f6f96] text-3xl font-bold tracking-[-3px] text-white animate-pulse mb-3 shadow-md">
          a
        </div>
        <p className="text-[11px] font-bold text-[#17324d] tracking-[1.4px] uppercase">
          Loading AttendMyEvent...
        </p>
      </div>
    );
  }

  // Route matching
  const isAdminRoute = pathname === "/admin82ohan" || pathname === "/admin82ohan/";
  const isSubscriptionRoute = pathname === "/subscription" || pathname === "/subscription/";
  const sharedEventMatch = pathname.match(/^\/event\/([^/]+)\/?$/);
  const sharedEventId = sharedEventMatch ? decodeURIComponent(sharedEventMatch[1]) : null;

  function renderMainContent() {
    if (isAdminRoute) {
      return <AdminPanelPage onToast={showToast} />;
    }

    if (sharedEventId) {
      return <SharedEventPage eventId={sharedEventId} onToast={showToast} />;
    }

    if (isSubscriptionRoute) {
      if (!user) {
        return (
          <LandingPage
            onAuthSuccess={() => {
              showToast("Signed in! Welcome to AttendMyEvent.");
              navigate("/subscription", { replace: true });
            }}
          />
        );
      }
      return <SubscriptionPage onToast={showToast} />;
    }

    if (user) {
      return (
        <DashboardPage
          userCoords={userCoords}
          isExactLocation={isExactLocation}
          onToast={showToast}
        />
      );
    }

    return (
      <LandingPage
        onAuthSuccess={() => showToast("Welcome to AttendMyEvent!")}
      />
    );
  }

  return (
    <div className="min-h-screen min-w-[320px] bg-[#f6f8fb] text-[#17212b] font-sans antialiased flex flex-col">
      {/* Global Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[#17324d] px-4 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          <CheckCircle2 className="size-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Full-Width Compact Navigation Bar */}
      <Navbar onOpenHostModal={() => setIsHostModalOpen(true)} />

      {/* Main Content */}
      <main className="flex-1 w-full">{renderMainContent()}</main>

      {/* Full-Width Footer */}
      <Footer />

      {/* Host Event Modal */}
      {user && (
        <HostEventModal
          isOpen={isHostModalOpen}
          onClose={() => setIsHostModalOpen(false)}
          userCoords={userCoords}
          onEventCreated={(createdEvent) => {
            showToast("Event published live! Share your invitation card now.");
            window.dispatchEvent(new Event("event-created"));
            if (createdEvent) {
              setNewlyHostedEvent(createdEvent);
            }
          }}
        />
      )}

      {/* Automatic Post-Publish Share Card Modal */}
      <ShareEventModal
        event={newlyHostedEvent}
        isOpen={Boolean(newlyHostedEvent)}
        justPublished={true}
        onClose={() => setNewlyHostedEvent(null)}
        onShared={() => {
          window.dispatchEvent(new Event("event-created"));
        }}
      />
    </div>
  );
}

export default App;
