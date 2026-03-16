/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './components/Dashboard';
import { DailyPlan } from './components/DailyPlan';
import { GoalsEvents } from './components/GoalsEvents';
import { Assistant } from './components/Assistant';
import { AuthProvider } from './components/AuthProvider';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  return (
    <AuthProvider>
      <Layout activeTab={activeTab} setActiveTab={setActiveTab}>
        {activeTab === 'dashboard' && <Dashboard />}
        {activeTab === 'daily' && <DailyPlan />}
        {activeTab === 'goals' && <GoalsEvents />}
        {activeTab === 'assistant' && <Assistant />}
      </Layout>
    </AuthProvider>
  );
}
