package com.pharmacypos

import android.os.Bundle
import android.view.WindowManager
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "PharmacyPOS"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  /**
   * FLAG_SECURE, set app-wide (not per-screen) because this is a pharmacy POS: every screen can
   * show patient names, prescriptions, sale amounts or admin credentials at some point. This
   * blocks screenshots and screen recording system-wide, and also blanks the app's thumbnail in
   * the Android recent-apps switcher — a native, zero-JS-dependency implementation deliberately
   * chosen over a third-party screenshot-block package, consistent with this project's general
   * "avoid adding native modules that aren't strictly necessary" stance (see MEMORY.md's Stack
   * Decision notes on this codebase's history of fragile native-dependency builds on Windows).
   */
  override fun onCreate(savedInstanceState: Bundle?) {
    window.setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE)
    super.onCreate(savedInstanceState)
  }
}
