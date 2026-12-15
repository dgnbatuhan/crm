import React, { useState } from 'react';
import { OrgProvider } from './context/OrgContext';
import { ActiveTab, Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { OrgTreePanel } from './components/org/OrgTreePanel';
import { OrgUsersPanel } from './components/org/OrgUsersPanel';
import { OrgRolesPanel } from './components/org/OrgRolesPanel';
import { DynamicSettingsPanel } from './components/org/DynamicSettingsPanel';

const CRM2Shell: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tree');

  return (
    <div className="flex min-h-screen bg-[#f4f6f9] text-slate-900">
      <Sidebar activeTab={activeTab} onSelectTab={setActiveTab} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar activeTab={activeTab} onSelectTab={setActiveTab} />
        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          {activeTab === 'tree' && <OrgTreePanel />}
          {activeTab === 'users' && <OrgUsersPanel />}
          {activeTab === 'roles' && <OrgRolesPanel />}
          {activeTab === 'settings' && <DynamicSettingsPanel />}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <OrgProvider>
      <CRM2Shell />
    </OrgProvider>
  );
}
