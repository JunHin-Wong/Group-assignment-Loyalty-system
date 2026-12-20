import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { IonButton, IonIcon, IonModal, IonRouterOutlet } from '@ionic/angular';

import { TabsPageRoutingModule } from './tabs-routing.module';
import { TabsPage } from './tabs.page';

@NgModule({
  imports: [
    CommonModule,
    TabsPageRoutingModule,
    IonRouterOutlet,
    IonIcon,
    IonModal,
    IonButton,
  ],
  declarations: [TabsPage],
})
export class TabsPageModule {}
