import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { colors } from '../theme';
import { MainStackParamList } from './types';
import { AppDrawer } from './AppDrawer';

// Day 2
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
// Day 3 — POS
import { PosHomeScreen } from '../screens/pos/PosHomeScreen';
import { BarcodeScannerScreen } from '../screens/pos/BarcodeScannerScreen';
import { PaymentScreen } from '../screens/pos/PaymentScreen';
import { SaleConfirmationScreen } from '../screens/pos/SaleConfirmationScreen';
import { ReceiptScreen } from '../screens/pos/ReceiptScreen';
// Day 4 — Medicines & Catalog
import { MedicineListScreen } from '../screens/medicines/MedicineListScreen';
import { MedicineDetailScreen } from '../screens/medicines/MedicineDetailScreen';
import { MedicineFormScreen } from '../screens/medicines/MedicineFormScreen';
import { CatalogScreen } from '../screens/medicines/CatalogScreen';
// Day 5 — Inventory
import { InventoryScreen } from '../screens/inventory/InventoryScreen';
import { BatchListScreen } from '../screens/inventory/BatchListScreen';
import { BatchDetailScreen } from '../screens/inventory/BatchDetailScreen';
import { InventoryTransactionsScreen } from '../screens/inventory/InventoryTransactionsScreen';
import { ExpiryScreen } from '../screens/inventory/ExpiryScreen';
import { LowStockScreen } from '../screens/inventory/LowStockScreen';
// Day 5 — Barcode (UI only)
import { BarcodeManageScreen } from '../screens/barcode/BarcodeManageScreen';
import { BarcodePrintScreen } from '../screens/barcode/BarcodePrintScreen';
import { BarcodeHistoryScreen } from '../screens/barcode/BarcodeHistoryScreen';
// Day 6 — Purchases & Suppliers
import { PurchaseListScreen } from '../screens/purchases/PurchaseListScreen';
import { NewPurchaseScreen } from '../screens/purchases/NewPurchaseScreen';
import { PurchaseDetailScreen } from '../screens/purchases/PurchaseDetailScreen';
import { SupplierListScreen } from '../screens/suppliers/SupplierListScreen';
import { SupplierProfileScreen } from '../screens/suppliers/SupplierProfileScreen';
import { SupplierFormScreen } from '../screens/suppliers/SupplierFormScreen';
// Day 7 — Customers
import { CustomerListScreen } from '../screens/customers/CustomerListScreen';
import { CustomerProfileScreen } from '../screens/customers/CustomerProfileScreen';
// Day 7 — Prescriptions & AI (UI)
import { PrescriptionListScreen } from '../screens/prescriptions/PrescriptionListScreen';
import { PrescriptionAddScreen } from '../screens/prescriptions/PrescriptionAddScreen';
import { PrescriptionDetailScreen } from '../screens/prescriptions/PrescriptionDetailScreen';
import { AiReviewScreen } from '../screens/prescriptions/AiReviewScreen';
// Day 7 — Sales & Returns
import { SalesListScreen } from '../screens/sales/SalesListScreen';
import { SaleDetailScreen } from '../screens/sales/SaleDetailScreen';
import { ReturnListScreen } from '../screens/returns/ReturnListScreen';
import { SaleReturnScreen } from '../screens/returns/SaleReturnScreen';
import { PurchaseReturnScreen } from '../screens/returns/PurchaseReturnScreen';
// Day 7 — Users
import { UserListScreen } from '../screens/users/UserListScreen';
import { UserFormScreen } from '../screens/users/UserFormScreen';
import { UserActivityScreen } from '../screens/users/UserActivityScreen';
// Day 7 — Settings, Reports, Notifications, Audit
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { PharmacyProfileScreen } from '../screens/settings/PharmacyProfileScreen';
import { CurrencyTaxScreen } from '../screens/settings/CurrencyTaxScreen';
import { PosSettingsScreen } from '../screens/settings/PosSettingsScreen';
import { InventorySettingsScreen } from '../screens/settings/InventorySettingsScreen';
import { SecurityScreen } from '../screens/settings/SecurityScreen';
import { MyProfileScreen } from '../screens/settings/MyProfileScreen';
import { PreferencesScreen } from '../screens/settings/PreferencesScreen';
import { NotificationPrefsScreen } from '../screens/settings/NotificationPrefsScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { ReportDetailScreen } from '../screens/reports/ReportDetailScreen';
import { NotificationsScreen } from '../screens/notifications/NotificationsScreen';
import { AuditLogScreen } from '../screens/misc/AuditLogScreen';
import { ChangePasswordScreen } from '../screens/auth/ChangePasswordScreen';

// SaaS Multi-Tenant & Billing screens
import { OrganizationSelectScreen } from '../screens/saas/OrganizationSelectScreen';
import { BillingSubscriptionScreen } from '../screens/saas/BillingSubscriptionScreen';
import { TeamMembersScreen } from '../screens/saas/TeamMembersScreen';
import { SuperAdminDashboardScreen } from '../screens/saas/SuperAdminDashboardScreen';

const Stack = createNativeStackNavigator<MainStackParamList>();

/**
 * Main app: one native stack (drawer roots + pushed screens registered flat)
 * with the custom AppDrawer overlaid on top — see MEMORY.md "Navigation
 * Style" (drawer, not bottom tabs) and the Stack decision (no
 * react-navigation/drawer because it needs Reanimated).
 */
export const MainNavigator: React.FC = () => {
  return (
    <View style={styles.flex}>
      <Stack.Navigator
        initialRouteName="Dashboard"
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        {/* Day 2 */}
        <Stack.Screen name="Dashboard" component={DashboardScreen} />

        {/* Day 3 — POS */}
        <Stack.Screen name="POS" component={PosHomeScreen} />
        <Stack.Screen name="BarcodeScanner" component={BarcodeScannerScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Payment" component={PaymentScreen} />
        <Stack.Screen name="SaleConfirmation" component={SaleConfirmationScreen} options={{ gestureEnabled: false }} />
        <Stack.Screen name="Receipt" component={ReceiptScreen} />

        {/* Day 4 */}
        <Stack.Screen name="Medicines" component={MedicineListScreen} />
        <Stack.Screen name="MedicineDetail" component={MedicineDetailScreen} />
        <Stack.Screen name="MedicineForm" component={MedicineFormScreen} />
        <Stack.Screen name="Catalog" component={CatalogScreen} />

        {/* Day 5 */}
        <Stack.Screen name="Inventory" component={InventoryScreen} />
        <Stack.Screen name="Batches" component={BatchListScreen} />
        <Stack.Screen name="BatchDetail" component={BatchDetailScreen} />
        <Stack.Screen name="InventoryTransactions" component={InventoryTransactionsScreen} />
        <Stack.Screen name="Expiry" component={ExpiryScreen} />
        <Stack.Screen name="LowStock" component={LowStockScreen} />
        <Stack.Screen name="BarcodeManage" component={BarcodeManageScreen} />
        <Stack.Screen name="BarcodePrint" component={BarcodePrintScreen} />
        <Stack.Screen name="BarcodeHistory" component={BarcodeHistoryScreen} />

        {/* Day 6 */}
        <Stack.Screen name="Purchases" component={PurchaseListScreen} />
        <Stack.Screen name="NewPurchase" component={NewPurchaseScreen} />
        <Stack.Screen name="PurchaseDetail" component={PurchaseDetailScreen} />
        <Stack.Screen name="Suppliers" component={SupplierListScreen} />
        <Stack.Screen name="SupplierProfile" component={SupplierProfileScreen} />
        <Stack.Screen name="SupplierForm" component={SupplierFormScreen} />

        {/* Day 7 */}
        <Stack.Screen name="Customers" component={CustomerListScreen} />
        <Stack.Screen name="CustomerProfile" component={CustomerProfileScreen} />
        <Stack.Screen name="Prescriptions" component={PrescriptionListScreen} />
        <Stack.Screen name="PrescriptionAdd" component={PrescriptionAddScreen} />
        <Stack.Screen name="PrescriptionDetail" component={PrescriptionDetailScreen} />
        <Stack.Screen name="AiReview" component={AiReviewScreen} />
        <Stack.Screen name="Sales" component={SalesListScreen} />
        <Stack.Screen name="SaleDetail" component={SaleDetailScreen} />
        <Stack.Screen name="Returns" component={ReturnListScreen} />
        <Stack.Screen name="SaleReturn" component={SaleReturnScreen} />
        <Stack.Screen name="PurchaseReturn" component={PurchaseReturnScreen} />
        <Stack.Screen name="Users" component={UserListScreen} />
        <Stack.Screen name="UserForm" component={UserFormScreen} />
        <Stack.Screen name="UserActivity" component={UserActivityScreen} />
        <Stack.Screen name="Reports" component={ReportsScreen} />
        <Stack.Screen name="ReportDetail" component={ReportDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="PharmacyProfile" component={PharmacyProfileScreen} />
        <Stack.Screen name="CurrencyTax" component={CurrencyTaxScreen} />
        <Stack.Screen name="PosSettings" component={PosSettingsScreen} />
        <Stack.Screen name="InventorySettings" component={InventorySettingsScreen} />
        <Stack.Screen name="Security" component={SecurityScreen} />
        <Stack.Screen name="MyProfile" component={MyProfileScreen} />
        <Stack.Screen name="Preferences" component={PreferencesScreen} />
        <Stack.Screen name="NotificationPrefs" component={NotificationPrefsScreen} />
        <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
        <Stack.Screen name="AuditLog" component={AuditLogScreen} />

        {/* SaaS Multi-Tenant & Subscription Screens */}
        <Stack.Screen name="OrganizationSelect" component={OrganizationSelectScreen} />
        <Stack.Screen name="BillingSubscription" component={BillingSubscriptionScreen} />
        <Stack.Screen name="TeamMembers" component={TeamMembersScreen} />
        <Stack.Screen name="SuperAdminDashboard" component={SuperAdminDashboardScreen} />
      </Stack.Navigator>

      <AppDrawer />
    </View>
  );
};

const styles = {
  flex: { flex: 1, backgroundColor: colors.background } as const,
};
