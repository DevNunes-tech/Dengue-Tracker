import { Routes, Route } from "react-router-dom"
import { AuthProvider } from "./context/AuthContext"
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute"
import ConsentBanner from "./components/ConsentBanner/ConsentBanner"
import Home from "./pages/Home/Home"
import LoginPage from "./pages/LoginPage/LoginPage"
import PrivacyPolicy from "./pages/Legal/PrivacyPolicy"
import Terms from "./pages/Legal/Terms"
import DataDeletion from "./pages/Legal/DataDeletion"

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/privacidade" element={<PrivacyPolicy />} />
        <Route path="/termos" element={<Terms />} />
        <Route path="/exclusao-de-dados" element={<DataDeletion />} />
        <Route
          path="/Home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
      </Routes>
      <ConsentBanner />
    </AuthProvider>
  )
}

export default App