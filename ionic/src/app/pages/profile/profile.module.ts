import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonRefresher,
  IonRefresherContent,
} from '@ionic/angular';

import { ProfilePageRoutingModule } from './profile-routing.module';
import { ProfilePage } from './profile.page';

@NgModule({
  imports: [
    CommonModule,
    ProfilePageRoutingModule,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonButton,
    IonIcon,
  ],
  declarations: [ProfilePage],
})
export class ProfilePageModule {}
