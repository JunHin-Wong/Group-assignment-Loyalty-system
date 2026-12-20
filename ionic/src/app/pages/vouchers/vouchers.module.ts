import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonModal,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
} from '@ionic/angular';

import { VouchersPageRoutingModule } from './vouchers-routing.module';
import { VouchersPage } from './vouchers.page';

@NgModule({
  imports: [
    CommonModule,
    VouchersPageRoutingModule,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonIcon,
    IonModal,
    IonButton,
  ],
  declarations: [VouchersPage],
})
export class VouchersPageModule {}
