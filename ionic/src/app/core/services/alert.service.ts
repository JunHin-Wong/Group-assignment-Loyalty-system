import { Injectable } from '@angular/core';
import Swal from 'sweetalert2';
import type { SweetAlertIcon } from 'sweetalert2';

/**
 * Simple helper service for SweetAlert2 popups and toasts across the Ionic app.
 * Note: heightAuto: false is required in Ionic so alerts don't shift ion-content height.
 */
@Injectable({
  providedIn: 'root',
})
export class AlertService {
  // Show a small SweetAlert2 toast banner at the top of the screen
  async showToast(message: string, icon: SweetAlertIcon = 'success'): Promise<void> {
    await Swal.fire({
      toast: true,
      position: 'top',
      icon,
      title: message,
      showConfirmButton: false,
      timer: 2200,
      timerProgressBar: true,
      heightAuto: false,
    });
  }

  // Show a SweetAlert2 popup message (success, error, info, warning)
  async showPopup(title: string, text: string, icon: SweetAlertIcon = 'info'): Promise<void> {
    await Swal.fire({
      title,
      text,
      icon,
      confirmButtonText: 'OK',
      confirmButtonColor: '#D95D39',
      heightAuto: false,
    });
  }

  // Show a SweetAlert2 confirmation dialog (returns true if user clicks Confirm)
  async confirm(title: string, text: string, confirmText = 'Confirm'): Promise<boolean> {
    const result = await Swal.fire({
      title,
      text,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: confirmText,
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#D95D39',
      cancelButtonColor: '#8C7F78',
      heightAuto: false,
    });

    return result.isConfirmed;
  }
}
