/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Landing } from "./pages/Landing";
import { Dashboard } from "./pages/Dashboard";
import { Leads } from "./pages/Leads";
import { AddLead } from "./pages/AddLead";
import { LeadDetails } from "./pages/LeadDetails";
import { EmailTemplates } from "./pages/EmailTemplates";
import { GenerateMessage } from "./pages/GenerateMessage";
import { CSVImport } from "./pages/CSVImport";
import { Settings } from "./pages/Settings";
import { FollowUps } from "./pages/FollowUps";

export default function App() {
  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/leads" element={<Leads />} />
          <Route path="/leads/new" element={<AddLead />} />
          <Route path="/leads/:id" element={<LeadDetails />} />
          <Route path="/follow-ups" element={<FollowUps />} />
          <Route path="/templates" element={<EmailTemplates />} />
          <Route path="/generate" element={<GenerateMessage />} />
          <Route path="/import" element={<CSVImport />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </Layout>
    </Router>
  );
}

