package app.musyx.player

import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.View
import android.view.ViewTreeObserver

import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.facebook.react.uimanager.util.ReactFindViewUtil

import expo.modules.ReactActivityDelegateWrapper

class MainActivity : ReactActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    setTheme(R.style.AppTheme)
    super.onCreate(null)
    holdSplashUntilHome()
  }

  private fun holdSplashUntilHome() {
    val content = findViewById<View>(android.R.id.content)
    val started = SystemClock.uptimeMillis()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      splashScreen.setOnExitAnimationListener { splash ->
        splash.animate().alpha(0f).setDuration(160L).withEndAction { splash.remove() }.start()
      }
    }

    // React can attach an empty root before its first UI commit. Wait for the
    // header, which is present even with no songs or denied media permission.
    content.viewTreeObserver.addOnPreDrawListener(object : ViewTreeObserver.OnPreDrawListener {
      override fun onPreDraw(): Boolean {
        val header = ReactFindViewUtil.findView(content, "musyx-home-header")
        val ready = header != null && header.width > 0 && header.height > 0
        // Fail open if startup fails, so a development error is never hidden indefinitely.
        if (!ready && SystemClock.uptimeMillis() - started < 8000L) return false
        content.viewTreeObserver.removeOnPreDrawListener(this)
        if (ready && Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
          window.setBackgroundDrawableResource(R.drawable.splashscreen)
          content.alpha = 0f
          content.animate().alpha(1f).setDuration(160L).withEndAction {
            window.setBackgroundDrawableResource(R.color.splashscreen_background)
          }.start()
        }
        return true
      }
    })
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "main"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate {
    return ReactActivityDelegateWrapper(
          this,
          BuildConfig.IS_NEW_ARCHITECTURE_ENABLED,
          object : DefaultReactActivityDelegate(
              this,
              mainComponentName,
              fabricEnabled
          ){})
  }

  /**
    * Align the back button behavior with Android S
    * where moving root activities to background instead of finishing activities.
    * @see <a href="https://developer.android.com/reference/android/app/Activity#onBackPressed()">onBackPressed</a>
    */
  override fun invokeDefaultOnBackPressed() {
      if (Build.VERSION.SDK_INT <= Build.VERSION_CODES.R) {
          if (!moveTaskToBack(false)) {
              // For non-root activities, use the default implementation to finish them.
              super.invokeDefaultOnBackPressed()
          }
          return
      }

      // Use the default back button implementation on Android S
      // because it's doing more than [Activity.moveTaskToBack] in fact.
      super.invokeDefaultOnBackPressed()
  }
}
