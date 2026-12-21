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

import { HistoryPageRoutingModule } from './history-routing.module';
import { HistoryPage } from './history.page';

@NgModule({
  imports: [
    CommonModule,
    HistoryPageRoutingModule,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonIcon,
    IonModal,
    IonButton,
  ],
  declarations: [HistoryPage],
})
export class HistoryPageModule {}
