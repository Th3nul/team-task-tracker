import { Injectable, inject } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { Observable, map } from 'rxjs';

import {
  ConfirmDialog,
  ConfirmDialogData
} from '../../shared/components/confirm-dialog/confirm-dialog';

@Injectable({ providedIn: 'root' })
export class DialogService {
  private readonly dialog = inject(Dialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog.open<boolean>(ConfirmDialog, {
      data,
      width: '440px',
      maxWidth: 'calc(100vw - 32px)',
      ariaLabel: data.title,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      disableClose: false,
      backdropClass: 'app-dialog-backdrop'
    }).closed.pipe(
      map(result => result === true)
    );
  }
}
